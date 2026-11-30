import { config } from "../config";
import { WIREFLOW_SIGNUP_URL } from "../brand";
import { wireflowProvider } from "./wireflow";

export type ImageResult =
  | { ok: true; url: string; provider: string }
  | { ok: false; placeholderUrl: string; error: string; signupUrl?: string };

export interface MediaProvider {
  name: string;
  generateImage(prompt: string): Promise<ImageResult>;
}

// Wireflow is the default media provider. Add another provider here and select it with MEDIA_PROVIDER.
export function getMediaProvider(): MediaProvider {
  return wireflowProvider;
}

export function placeholderImage(error: string): ImageResult {
  return {
    ok: false,
    placeholderUrl: `${config.appUrl}/placeholder-mms.svg`,
    error,
    signupUrl: WIREFLOW_SIGNUP_URL,
  };
}
