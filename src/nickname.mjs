// Client and Worker normalize to NFKC before checking display names.
export const namePattern =
  /^(?!.*[\u115F\u1160\u3164\uFFA0])[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Latin}ー々0-9 _-]{1,12}$/u
