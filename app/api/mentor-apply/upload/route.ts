import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { scanUploadedFile } from "@/lib/adapters/virus-scan";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const docType = String(formData.get("type") || "");

    if (!["degree_certificate", "cv"].includes(docType)) {
      return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a file." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported format. Upload a PDF, JPG, or PNG file." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 10 MB maximum size." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match the declared file type." },
        { status: 400 }
      );
    }

    const scanResult = await scanUploadedFile({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!scanResult.clean) {
      return NextResponse.json({ error: "File failed security scan." }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    // Ensure user has a draft application
    let { data: draft } = await supabase
      .from("mentor_applications")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "draft")
      .maybeSingle();

    if (!draft) {
      const { data: created, error: createErr } = await supabase
        .from("mentor_applications")
        .insert({
          user_id: user.id,
          status: "draft",
          primary_email: user.email || "",
        })
        .select("id")
        .single();
      if (createErr || !created) {
        return NextResponse.json({ error: "Failed to initialize application." }, { status: 500 });
      }
      draft = created;
    }

    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
    const objectPath = `${user.id}/${draft.id}/${docType}-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("application-docs")
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    // Replace previous document of same type for this draft
    await supabase
      .from("application_documents")
      .delete()
      .eq("application_id", draft.id)
      .eq("type", docType);

    const { data: docRow, error: docErr } = await supabase
      .from("application_documents")
      .insert({
        application_id: draft.id,
        type: docType,
        file_path: objectPath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        status: "uploaded",
      })
      .select("*")
      .single();

    if (docErr) {
      return NextResponse.json({ error: docErr.message }, { status: 500 });
    }

    const { data: signed } = await supabase.storage
      .from("application-docs")
      .createSignedUrl(objectPath, 3600);

    return NextResponse.json({
      document: docRow,
      signedUrl: signed?.signedUrl || null,
    });
  } catch (err: any) {
    console.error("[Mentor Apply Upload Error]", err);
    return NextResponse.json({ error: "Failed to upload document." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const docId = request.nextUrl.searchParams.get("docId");
    if (!docId) {
      return NextResponse.json({ error: "docId is required." }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const { data: doc } = await supabase
      .from("application_documents")
      .select("id, file_path, application_id, mentor_applications!inner(user_id)")
      .eq("id", docId)
      .maybeSingle();

    const ownerId = (doc as any)?.mentor_applications?.user_id;
    if (!doc || ownerId !== user.id) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const { data: signed } = await supabase.storage
      .from("application-docs")
      .createSignedUrl(doc.file_path, 3600);

    return NextResponse.json({ signedUrl: signed?.signedUrl || null });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to generate signed URL." }, { status: 500 });
  }
}

