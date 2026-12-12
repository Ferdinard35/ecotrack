import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { env, uploadsEnabled } from './env';
import { HttpError } from '../utils/HttpError';

if (uploadsEnabled) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface StoredImage {
  url: string;
  publicId: string;
}

// one folder per residence, e.g. Ecotrack/akuafo-hall
export function residenceFolder(residenceSlug: string): string {
  return `${env.CLOUDINARY_FOLDER}/${residenceSlug}`;
}

export function uploadImage(buffer: Buffer, residenceSlug: string): Promise<StoredImage> {
  if (!uploadsEnabled) {
    throw new HttpError(503, 'Photo uploads are not configured on the server');
  }
  const folder = residenceFolder(residenceSlug);
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      // folder = public_id path, asset_folder = where it shows in the media library
      { folder, asset_folder: folder, resource_type: 'image' },
      (error, result?: UploadApiResponse) => {
        if (error || !result) return reject(error ?? new Error('Upload failed'));
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId?: string | null): Promise<void> {
  if (!uploadsEnabled || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    // don't fail the request over a leftover image
    console.warn(`Could not delete image ${publicId}:`, err);
  }
}

// delete the images, then the empty folder. failures are ignored
export async function deleteResidenceImages(publicIds: string[], residenceSlug: string): Promise<void> {
  if (!uploadsEnabled) return;
  for (let i = 0; i < publicIds.length; i += 100) {
    try {
      await cloudinary.api.delete_resources(publicIds.slice(i, i + 100));
    } catch (err) {
      console.warn('Could not delete some residence images:', err);
    }
  }
  try {
    await cloudinary.api.delete_folder(residenceFolder(residenceSlug));
  } catch {
    // folder won't exist if nothing was ever uploaded
  }
}
