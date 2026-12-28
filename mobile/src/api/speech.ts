import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';

import { apiUrl, authHeaders } from './client';

export type Transcription = { spoken: string } | { error: string };

export async function transcribe(
  uri: string,
  speechCode: string,
  getAccessToken: () => string | null,
): Promise<Transcription> {
  try {
    const formData = new FormData();
    formData.append('audio', new File(uri));
    formData.append('language', speechCode);

    const response = await fetch(`${apiUrl()}/api/agent/stt`, {
      method: 'POST',
      headers: authHeaders(getAccessToken),
      body: formData,
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data) {
      return { error: 'Speech recognition is slow or down right now — try again.' };
    }

    const spoken = (data.text || data.generated_text || data[0]?.generated_text || '').trim();
    if (!spoken) return { error: "We couldn't hear you — try again." };
    return { spoken };
  } catch {
    return { error: 'Something went wrong — try again.' };
  }
}
