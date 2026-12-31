import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { fileTypeFromBuffer } from 'file-type';
import { blogPictureFolder, PICTURE_TYPES } from '@/lib/blog-pictures';
import { requireTeam } from '@/lib/route-guards';

// The extension comes from the checked MIME type, never from the file name,
// so no .html or .svg can land in the folder.
// Blog images from the admin panel: staff only.
export async function POST(request: NextRequest) {
  const guard = await requireTeam(request, "blog", "change");
  if (!guard.ok) return guard.response;
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Validiere Dateityp
    if (!PICTURE_TYPES.has(file.type)) {
      return NextResponse.json({ error: 'Only images are allowed.' }, { status: 400 });
    }

    // Validiere Dateigröße (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return NextResponse.json({ error: 'The file is too large (5 MB at most).' }, { status: 400 });
    }

    // Der MIME-Typ kommt vom Client. Die Magic Bytes des Inhalts müssen
    // denselben erlaubten Typ ergeben; die Endung folgt dem erkannten Typ.
    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = await fileTypeFromBuffer(buffer);
    const fileExtension = detected && detected.mime === file.type ? PICTURE_TYPES.get(detected.mime) : undefined;
    if (!fileExtension) {
      return NextResponse.json({ error: 'The content of the file does not match its image type.' }, { status: 400 });
    }

    // Erstelle Upload-Verzeichnis
    const uploadDir = blogPictureFolder();
    await mkdir(uploadDir, { recursive: true });

    // Generiere eindeutigen Dateinamen und speichere
    const fileName = `${uuidv4()}${fileExtension}`;
    const filePath = path.join(uploadDir, fileName);
    await writeFile(filePath, buffer);

    // Gebe die relative URL zurück
    const imageUrl = `/uploads/blog/${fileName}`;
    
    return NextResponse.json({ 
      success: true, 
      url: imageUrl,
      message: 'Image uploaded.'
    });

  } catch (error) {
    console.error('Upload-Fehler:', error);
    return NextResponse.json({ 
      error: 'The image could not be uploaded.' 
    }, { status: 500 });
  }
}