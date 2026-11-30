// Bound the raw request before multipart parsing allocates file buffers.
const maxRequestBytes = 41 * 1024 * 1024;
export async function readUploadForm(request: Request): Promise<FormData | Response> {
  const tooLarge = () => Response.json({ error: "Upload exceeds the 40 MiB batch limit" }, { status: 413 });
  if (Number(request.headers.get("content-length")) > maxRequestBytes) return tooLarge();
  if (!request.body) return Response.json({ error: "Missing form data" }, { status: 400 });
  let bytes = 0;
  const limited = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > maxRequestBytes) throw new Error("Upload too large");
      controller.enqueue(chunk);
    }
  }));
  try {
    const form = await new Response(limited, { headers: request.headers }).formData();
    const files = [...form.values()].filter((value): value is File => typeof value !== "string" && value.size > 0);
    if (files.length > 8 || files.some(file => file.size > 20 * 1024 * 1024)
      || files.reduce((sum,file) => sum + file.size, 0) > 40 * 1024 * 1024) return tooLarge();
    return form;
  } catch {
    return bytes > maxRequestBytes ? tooLarge() : Response.json({ error: "Invalid form data" }, { status: 400 });
  }
}
