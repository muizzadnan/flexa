/**
 * Outlook / Microsoft Graph Integration Service
 *
 * Handles MSAL OAuth 2.0 token management and inbox sync
 * via the Microsoft Graph API.
 */
import {
  ConfidentialClientApplication,
  type AuthorizationCodeRequest,
  type AuthorizationUrlRequest,
} from "@azure/msal-node";
import { Client } from "@microsoft/microsoft-graph-client";
import * as admin from "firebase-admin";
import type { RawEmail } from "./gmail";

const GRAPH_SCOPES = [
  "https://graph.microsoft.com/Mail.Read",
  "https://graph.microsoft.com/User.Read",
  "offline_access",
];

function createMsalApp(): ConfidentialClientApplication {
  return new ConfidentialClientApplication({
    auth: {
      clientId: process.env.MICROSOFT_CLIENT_ID || "",
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
      authority: `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID || "organizations"}`,
    },
  });
}

/** Returns the Microsoft OAuth consent-screen URL for the given orgId. */
export async function getOutlookAuthUrl(
  orgId: string,
  stateToken: string
): Promise<string> {
  const msalApp = createMsalApp();
  const urlRequest: AuthorizationUrlRequest = {
    scopes: GRAPH_SCOPES,
    redirectUri:
      process.env.MICROSOFT_REDIRECT_URI ||
      "https://us-central1-freight11.cloudfunctions.net/outlookOAuthCallbackHttp",
    state: stateToken,
  };
  return msalApp.getAuthCodeUrl(urlRequest);
}

/** Exchanges an auth code for tokens and saves them to Firestore. */
export async function handleOutlookCallback(
  code: string,
  orgId: string,
  db: admin.firestore.Firestore
): Promise<string> {
  const msalApp = createMsalApp();
  const redirectUri =
    process.env.MICROSOFT_REDIRECT_URI ||
    "https://us-central1-freight11.cloudfunctions.net/outlookOAuthCallbackHttp";

  const tokenRequest: AuthorizationCodeRequest = {
    code,
    scopes: GRAPH_SCOPES,
    redirectUri,
  };

  const tokenResponse = await msalApp.acquireTokenByCode(tokenRequest);

  const graphClient = Client.init({
    authProvider: (done) => done(null, tokenResponse.accessToken),
  });

  const me = await graphClient.api("/me").select("mail,userPrincipalName").get();
  const email: string = me.mail || me.userPrincipalName || "unknown";

  // MSAL manages token cache internally; we persist account identifier + tokens
  const account = tokenResponse.account;
  const expiresAt = tokenResponse.expiresOn?.getTime() || 0;

  await db
    .collection("emailConnections")
    .doc(orgId)
    .collection("accounts")
    .doc("outlook")
    .set({
      provider: "outlook",
      email,
      accessToken: tokenResponse.accessToken,
      refreshToken: "",
      accountId: account?.homeAccountId || "",
      expiresAt,
      connectedAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncAt: null,
    });

  return email;
}

export interface OutlookTokens {
  accessToken: string;
  accountId: string;
  expiresAt: number;
}

/**
 * Fetches emails received after `sinceDate` from the connected Outlook inbox.
 * Silently refreshes the access token via MSAL cache when needed.
 */
export async function syncOutlookInbox(
  orgId: string,
  tokens: OutlookTokens,
  db: admin.firestore.Firestore,
  sinceDate: Date
): Promise<RawEmail[]> {
  let accessToken = tokens.accessToken;

  // Refresh if within 60 seconds of expiry
  if (tokens.expiresAt && Date.now() > tokens.expiresAt - 60_000) {
    const msalApp = createMsalApp();
    const accounts = await msalApp.getTokenCache().getAllAccounts();
    const account = accounts.find((a) => a.homeAccountId === tokens.accountId);

    if (account) {
      const silentResult = await msalApp.acquireTokenSilent({
        scopes: GRAPH_SCOPES,
        account,
      });
      accessToken = silentResult.accessToken;
      const newExpiry = silentResult.expiresOn?.getTime() || 0;

      await db
        .collection("emailConnections")
        .doc(orgId)
        .collection("accounts")
        .doc("outlook")
        .update({ accessToken, expiresAt: newExpiry });
    }
  }

  const graphClient = Client.init({
    authProvider: (done) => done(null, accessToken),
  });

  const isoSince = sinceDate.toISOString();
  const filter = `receivedDateTime ge ${isoSince}`;

  const response = await graphClient
    .api("/me/mailFolders/inbox/messages")
    .filter(filter)
    .select("id,conversationId,subject,from,toRecipients,body,receivedDateTime")
    .top(50)
    .get();

  const messages: any[] = response.value || [];
  const emails: RawEmail[] = [];

  for (const msg of messages) {
    const bodyContent: string = msg.body?.content || "";
    const plainBody =
      msg.body?.contentType === "html" ? stripHtml(bodyContent) : bodyContent;

    emails.push({
      messageId: msg.id,
      threadId: msg.conversationId || "",
      subject: msg.subject || "",
      from: msg.from?.emailAddress?.address || "",
      to: (msg.toRecipients || [])
        .map((r: any) => r.emailAddress?.address)
        .join(", "),
      body: plainBody,
      receivedAt: msg.receivedDateTime
        ? new Date(msg.receivedDateTime).toISOString()
        : new Date().toISOString(),
    });
  }

  return emails;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}
