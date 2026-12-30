/** The picture as a JPEG of at most `longest` pixels a side, on white where it was see-through. Leaves out what the camera wrote into the file, such as the place. */
export async function smallJpeg(file: Blob, longest: number): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error('เปิดภาพนี้ไม่ได้ ใช้ไฟล์ JPG, PNG หรือ WebP'); });
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const save = (quality: number) => new Promise<Blob>((done, fail) => canvas.toBlob((blob) => blob ? done(blob) : fail(new Error('ย่อภาพนี้ไม่ได้ ลองภาพอื่น')), 'image/jpeg', quality));
  const fine = await save(.82);
  return fine.size <= 500_000 ? fine : save(.6);
}
