export interface StoredObjectPayload {
  objectKey: string;
  buffer: Buffer;
  mimeType: string;
}

export interface StorageProvider {
  putObject(payload: StoredObjectPayload): Promise<void>;
  getSignedDownloadUrl(
    objectKey: string,
    ttlSeconds: number,
  ): Promise<string | null>;
  getObjectBuffer(objectKey: string): Promise<Buffer>;
  deleteObject(objectKey: string): Promise<void>;
}
