/**
 * 영어 대화에 모국어를 섞어 썼는지. 그러면 바로 보내지 않고 영어 문장을 먼저 보여 줘요.
 * shortcut: 스페인어·인도네시아어를 강세 없이 쓰면 글자만으로는 몰라요. 그때는 그대로 AI에게 가요 (필요하면 서버에서 언어를 가려요)
 */
export const needsEnglish = (text: string, native: string) =>
  native !== 'en' && (/(?!\p{Script=Latin})\p{L}/u.test(text) || (['es', 'id', 'vi'].includes(native) && /[¿¡À-ɏḀ-ỿ]/.test(text)));
