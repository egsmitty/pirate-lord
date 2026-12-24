import { randomInt } from 'node:crypto';

/** Consonants only, without L (looks like 1 or I). No vowels means almost no words. */
export const CODE_LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
export const CODE_LENGTH = 4;

/** What still looks rude without vowels. */
const RUDE =
  /F[CKQ]{1,2}|SHT|CNT|KNT|D[CK]K|C[CK]K|PSS|BTC|TW?T|WNK|FGT|FGG|N[GK]G|NGR|KKK|SX|PNS|VGN|SST|PRN|CRP|WTF|STF|DMN|GDM|HTR|NZ|SS|XXX/;

export const isRude = (code: string): boolean => RUDE.test(code);

export function newCode(taken: (code: string) => boolean): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
    if (!isRude(code) && !taken(code)) return code;
  }
}
