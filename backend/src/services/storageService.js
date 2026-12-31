import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { unavailable } from "../utils/httpError.js";

const URL_LIFETIME_S = 10 * 60;

const cloudinaryDriver = {
  name: "cloudinary",
  async save(buffer, { folder, isImage, isPrivate, ext }) {
    const options = {
      folder: `berry/${folder}`,
      resource_type: isImage ? "image" : "raw",
      // "authenticated" files cannot be opened without a signed link.
      type: isPrivate ? "authenticated" : "upload",
      ...(isImage ? {} : { public_id: `${randomBytes(12).toString("hex")}.${ext}` }),
    };
    const result = await new Promise((resolve, reject) =>
      cloudinary.uploader.upload_stream(options, (error, ok) => (error ? reject(error) : resolve(ok))).end(buffer),
    );
    return { publicId: result.public_id, format: result.format || ext, url: isPrivate ? "" : result.secure_url };
  },
  signedUrl: (file) =>
    cloudinary.utils.private_download_url(file.publicId, file.isImage ? file.format : "", {
      resource_type: file.isImage ? "image" : "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + URL_LIFETIME_S,
    }),
  remove: (file) =>
    cloudinary.uploader.destroy(file.publicId, {
      resource_type: file.isImage ? "image" : "raw", type: file.visibility === "private" ? "authenticated" : "upload",
    }),
};

// Development only: lets the app run before a Cloudinary account is connected.
const LOCAL_DIR = path.resolve(".local-uploads");
const localSecret = randomBytes(32);
const sign = (name, expires) => createHmac("sha256", localSecret).update(`${name}:${expires}`).digest("hex");
const localDriver = {
  name: "local",
  async save(buffer, { isPrivate, ext }) {
    await mkdir(LOCAL_DIR, { recursive: true });
    const name = `${isPrivate ? "private" : "public"}-${randomBytes(12).toString("hex")}.${ext}`;
    await writeFile(path.join(LOCAL_DIR, name), buffer);
    return { publicId: name, format: ext, url: isPrivate ? "" : `${env.publicUrl}/local-files/${name}` };
  },
  signedUrl(file) {
    const expires = Date.now() + URL_LIFETIME_S * 1000;
    return `${env.publicUrl}/local-files/${file.publicId}?expires=${expires}&sig=${sign(file.publicId, expires)}`;
  },
  remove: (file) => unlink(path.join(LOCAL_DIR, path.basename(file.publicId))).catch(() => {}),
};

export function storage() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    return cloudinaryDriver;
  }
  if (env.isProduction) throw unavailable("File uploads are not set up on this server yet.");
  return localDriver;
}

export async function serveLocalFile(req, res) {
  const name = path.basename(req.params.name);
  if (!name.startsWith("public-")) {
    const given = Buffer.from(String(req.query.sig || ""));
    const expected = Buffer.from(sign(name, req.query.expires));
    if (given.length !== expected.length || !timingSafeEqual(given, expected) || Number(req.query.expires) < Date.now()) {
      return res.status(403).json({ error: { message: "This link has expired." } });
    }
  }
  try {
    const data = await readFile(path.join(LOCAL_DIR, name));
    res.set("Cross-Origin-Resource-Policy", "cross-origin").type(path.extname(name)).send(data);
  } catch {
    res.status(404).json({ error: { message: "File not found." } });
  }
}
