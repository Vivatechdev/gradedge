export interface CaptchaVerificationResult {
  success: boolean;
  mocked?: boolean;
  error?: string;
}

export interface CaptchaAdapter {
  verify(token: string, remoteIp?: string): Promise<CaptchaVerificationResult>;
}

class TurnstileCaptchaAdapter implements CaptchaAdapter {
  private secretKey: string;

  constructor(secretKey: string) {
    this.secretKey = secretKey;
  }

  async verify(token: string, remoteIp?: string): Promise<CaptchaVerificationResult> {
    if (!token) {
      return { success: false, error: "CAPTCHA verification token is required." };
    }

    const formData = new URLSearchParams();
    formData.set("secret", this.secretKey);
    formData.set("response", token);
    if (remoteIp) formData.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });

    const data = await res.json();
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: "CAPTCHA verification failed. Please try again.",
      };
    }

    return { success: true };
  }
}

class MockCaptchaAdapter implements CaptchaAdapter {
  async verify(token: string): Promise<CaptchaVerificationResult> {
    const isMockAllowed =
      process.env.MOCK_SERVICES !== "false" && process.env.NODE_ENV !== "production";

    if (!isMockAllowed) {
      return {
        success: false,
        error: "CAPTCHA_SECRET_KEY is not configured in production.",
      };
    }

    if (!token || token.trim().length < 3) {
      return {
        success: false,
        mocked: true,
        error: "Please complete the verification check before submitting.",
      };
    }

    console.log(`[MOCK CAPTCHA] Verified challenge token: ${token.slice(0, 24)}...`);
    return { success: true, mocked: true };
  }
}

export function getCaptchaAdapter(): CaptchaAdapter {
  const secretKey = process.env.CAPTCHA_SECRET_KEY;
  if (secretKey && secretKey.trim().length > 0 && !secretKey.includes("mock")) {
    return new TurnstileCaptchaAdapter(secretKey.trim());
  }
  return new MockCaptchaAdapter();
}

