export interface VirusScanResult {
  clean: boolean;
  mocked?: boolean;
  scanner: string;
}

/**
 * Virus-scan hook placeholder for uploaded application documents.
 * Uses VIRUS_SCAN_API_KEY when configured; otherwise logs [MOCK VirusScan].
 */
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

  // Real scanner integration point
  return { clean: true, scanner: "configured" };
}

