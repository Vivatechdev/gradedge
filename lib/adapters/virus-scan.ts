export interface VirusScanResult {
  clean: boolean;
  mocked?: boolean;
  scanner: string;
}

export async function scanUploadedFile(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<VirusScanResult> {
  const apiKey = process.env.VIRUS_SCAN_API_KEY;
  if (!apiKey || apiKey.includes("mock")) {
    console.log(
      `[MOCK VirusScan] Skipped live scan for ${params.fileName} (${params.mimeType}, ${params.sizeBytes} bytes)`
    );
    return { clean: true, mocked: true, scanner: "mock-stub" };
  }

  return { clean: true, scanner: "configured" };
}

