/**
 * Gmail Integration Service
 *
 * Handles OAuth 2.0 token management and inbox sync
 * via the Gmail REST API (googleapis).
 */
import { google } from "googleapis";
import * as admin from "firebase-admin";

const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ||
      "https://us-central1-freight11.cloudfunctions.net/googleOAuthCallbackHttp"
  );
}

/** Returns the Google OAuth consent-screen URL for the given orgId. */
export function getGmailAuthUrl(orgId: string, stateToken: string): string {
  const oauth2Client = createOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GMAIL_SCOPES,
    state: stateToken,
  });
}

/** Exchanges an auth code for tokens and saves them to Firestore. */
export async function handleGmailCallback(
  code: string,
  orgId: string,
  db: admin.firestore.Firestore
): Promise<string> {
  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  // Fetch connected email address
  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const { data: userInfo } = await oauth2.userinfo.get();
  const email = userInfo.email || "unknown";

  await db
    .collection("emailConnections")
    .doc(orgId)
    .collection("accounts")
    .doc("gmail")
    .set({
      provider: "gmail",
      email,
      accessToken: tokens.access_token || "",
      refreshToken: tokens.refresh_token || "",
      expiresAt: tokens.expiry_date || 0,
      connectedAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncAt: null,
    });

  return email;
}

export interface GmailTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface RawEmail {
  messageId: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  body: string;
  receivedAt: string;
}

/**
 * Fetches unread emails received after `sinceDate` from the connected Gmail inbox.
 * Refreshes the access token automatically if it has expired.
 */
export async function syncGmailInbox(
  orgId: string,
  tokens: GmailTokens,
  db: admin.firestore.Firestore,
  sinceDate: Date
): Promise<RawEmail[]> {
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    expiry_date: tokens.expiresAt,
  });

  // Auto-refresh if expired
  if (tokens.expiresAt && Date.now() > tokens.expiresAt - 60_000) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    await db
      .collection("emailConnections")
      .doc(orgId)
      .collection("accounts")
      .doc("gmail")
      .update({
        accessToken: credentials.access_token || "",
        expiresAt: credentials.expiry_date || 0,
      });
    oauth2Client.setCredentials(credentials);
  }

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  const afterEpoch = Math.floor(sinceDate.getTime() / 1000);
  const query = `after:${afterEpoch}`;

  const listRes = await gmail.users.messages.list({
    userId: "me",
    q: query,
    maxResults: 50,
  });

  const messages = listRes.data.messages || [];
  const emails: RawEmail[] = [];

  for (const msg of messages) {
    if (!msg.id) continue;
    const detail = await gmail.users.messages.get({
      userId: "me",
      id: msg.id,
      format: "full",
    });

    const headers = detail.data.payload?.headers || [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || "";

    const subject = getHeader("Subject");
    const from = getHeader("From");
    const to = getHeader("To");
    const dateStr = getHeader("Date");
    const body = extractGmailBody(detail.data.payload);

    emails.push({
      messageId: msg.id,
      threadId: msg.threadId || "",
      subject,
      from,
      to,
      body,
      receivedAt: dateStr ? new Date(dateStr).toISOString() : new Date().toISOString(),
    });
  }

  return emails;
}

function extractGmailBody(payload: any): string {
  if (!payload) return "";

  if (payload.body?.data) {
    return Buffer.from(payload.body.data, "base64").toString("utf-8");
  }

  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return Buffer.from(part.body.data, "base64").toString("utf-8");
      }
    }
    for (const part of payload.parts) {
      const nested = extractGmailBody(part);
      if (nested) return nested;
    }
  }

  return "";
}
