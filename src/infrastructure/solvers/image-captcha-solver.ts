import axios from 'axios';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { UnsupportedCaptchaTypeError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';

export class ImageCaptchaSolver implements ICaptchaSolver {
  readonly supportedTypes = [CaptchaType.IMAGE];

  constructor(private readonly provider: ISolverProvider) {}

  canSolve(challenge: CaptchaChallenge): boolean {
    return (
      challenge.type === CaptchaType.IMAGE &&
      this.provider.supportedTypes.includes(CaptchaType.IMAGE)
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    if (!this.canSolve(challenge)) {
      throw new UnsupportedCaptchaTypeError(challenge.type);
    }

    // If imageData is a URL, download and convert to base64
    let enrichedChallenge = challenge;
    if (challenge.imageData && challenge.imageData.startsWith('http')) {
      const base64 = await this.downloadImageAsBase64(challenge.imageData);
      enrichedChallenge = {
        ...challenge,
        imageData: base64,
      };
    }

    return this.provider.solve(enrichedChallenge);
  }

  private async downloadImageAsBase64(url: string): Promise<string> {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 15000,
    });

    const buffer = Buffer.from(response.data);
    return buffer.toString('base64');
  }
}
