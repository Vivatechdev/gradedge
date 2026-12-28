import crypto from "crypto";

export interface IdVerificationRequest {
  applicationId: string;
  userId: string;
  fullName: string;
  email: string;
  country: string;
}

export interface IdVerificationSessionResult {
  sessionId: string;
  verificationUrl: string;
  provider: string;
  status: "id_pending" | "id_verified" | "id_failed";
  mocked?: boolean;
  message?: string;
}

export type MappedIdResult = "verified" | "failed" | "needs_review";

export interface IdVerificationWebhookResult {
  reference: string;
  provider: string;
  result: MappedIdResult;
  reason?: string;
}

export interface IdVerificationProvider {
  createSession(params: IdVerificationRequest): Promise<IdVerificationSessionResult>;
  handleWebhook(
    payload: Record<string, any>,
    signature?: string | null
  ): Promise<IdVerificationWebhookResult>;
  mapProviderResult(rawStatus: string): MappedIdResult;
}

export type IdVerificationAdapter = IdVerificationProvider;

class LiveIdVerificationAdapter implements IdVerificationProvider {
  private apiKey: string;
  private provider: string;

  constructor(apiKey: string, provider: string) {
    this.apiKey = apiKey;
    this.provider = provider;
  }

  async createSession(params: IdVerificationRequest): Promise<IdVerificationSessionResult> {
    const endpoint =
      process.env.ID_VERIFICATION_API_URL || "https://api.veriff.example/v1/sessions";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider: this.provider,
        reference: params.applicationId,
        person: {
          fullName: params.fullName,
          email: params.email,
          country: params.country,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || "Failed to create ID verification session.");
    }

    return {
      sessionId: data.sessionId || data.id,
      verificationUrl: data.verificationUrl || data.url || "",
      provider: this.provider,
      status: "id_pending",
    };
  }

  async handleWebhook(
    payload: Record<string, any>,
    signature?: string | null
  ): Promise<IdVerificationWebhookResult> {
    const secret = process.env.ID_VERIFICATION_WEBHOOK_SECRET;
    if (secret && signature) {
      const expected = crypto
        .createHmac("sha256", secret)
        .update(JSON.stringify(payload))
        .digest("hex");
      if (signature !== expected) {
        throw new Error("Invalid ID verification webhook signature.");
      }
    }

    const rawStatus = String(
      payload?.status || payload?.verification?.status || payload?.result || "needs_review"
    );
    const reference = String(
      payload?.reference || payload?.vendorData || payload?.sessionId || ""
    );
    return {
      reference,
      provider: this.provider,
      result: this.mapProviderResult(rawStatus),
      reason: payload?.reason ? String(payload.reason) : undefined,
    };
  }

  mapProviderResult(rawStatus: string): MappedIdResult {
    const s = rawStatus.toLowerCase();
    if (["approved", "verified", "success", "completed", "passed"].includes(s)) {
      return "verified";
    }
    if (["declined", "rejected", "failed", "expired", "abandoned"].includes(s)) {
      return "failed";
    }
    return "needs_review";
  }
}

class ManualIdVerificationAdapter implements IdVerificationProvider {
  async createSession(params: IdVerificationRequest): Promise<IdVerificationSessionResult> {
    const isMockAllowed =
      process.env.MOCK_SERVICES !== "false" || !process.env.ID_VERIFICATION_API_KEY;

    console.log(
      `[MOCK ID Verification] Manual stub session created for application ${params.applicationId} (${params.email}).`
    );

    return {
      sessionId: `manual_idv_${params.applicationId.slice(0, 8)}_${Date.now()}`,
      verificationUrl: "",
      provider: isMockAllowed ? "manual" : "manual",
      status: "id_pending",
      mocked: true,
      message:
        "Manual ID verification mode active. Applicant uploads government ID and selfie to private storage for admin review.",
    };
  }

  async handleWebhook(payload: Record<string, any>): Promise<IdVerificationWebhookResult> {
    const rawStatus = String(payload?.status || "needs_review");
    return {
      reference: String(payload?.reference || ""),
      provider: "manual",
      result: this.mapProviderResult(rawStatus),
      reason: payload?.reason ? String(payload.reason) : undefined,
    };
  }

  mapProviderResult(rawStatus: string): MappedIdResult {
    const s = rawStatus.toLowerCase();
    if (["verified", "approved"].includes(s)) return "verified";
    if (["failed", "declined", "rejected"].includes(s)) return "failed";
    return "needs_review";
  }
}

export function getIdVerificationAdapter(): IdVerificationProvider {
  const apiKey = process.env.ID_VERIFICATION_API_KEY;
  const provider = (process.env.ID_VERIFICATION_PROVIDER || "manual").toLowerCase();
  if (
    provider !== "manual" &&
    apiKey &&
    apiKey.trim().length > 0 &&
    !apiKey.includes("mock")
  ) {
    return new LiveIdVerificationAdapter(apiKey.trim(), provider);
  }
  return new ManualIdVerificationAdapter();
}
