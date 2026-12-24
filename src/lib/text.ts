const cyrillic = 'абвгдежзийклмнопрстуфхцчшщъыьэюя';
const latin = 'a b v g d e zh z i y k l m n o p r s t u f kh ts ch sh shch - y - e yu ya'.split(' ');
export function transform(text: string, config: {lowercase:boolean; accents:boolean; romanize:boolean; punctuation:boolean; country:string}) {
  return text.split(/(```[\s\S]*?```|`[^`]*`|https?:\/\/\S+|<[@#:][^>]+>|<a?:[^>]+>)/g).map((part,i) => {
    if (i % 2) return part;
    if (config.romanize) part = part.replace(/[а-яё]/gi, c => {
      const lower = c.toLowerCase();
      const value = lower === 'ё' ? 'yo' : latin[cyrillic.indexOf(lower)];
      return c === lower ? value : value.charAt(0).toUpperCase() + value.slice(1);
    });
    if (config.accents) part = part.replace(/đ/g,'d').replace(/Đ/g,'D').normalize('NFD').replace(/\p{M}/gu,'');
    if (config.lowercase) part = part.toLowerCase();
    if (config.punctuation) part = part.replace(/[.,!?;:。！？、]/g,'');
    return part;
  }).join(''); 
}
// yo