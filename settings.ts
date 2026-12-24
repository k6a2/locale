import { defineSettings, setting } from '@unbound-app/settings/schema';
export default defineSettings({
 enabled: setting.boolean({default:false,title:'ENABLED'}),
 mode: setting.choice({default:'format',title:'MODE',options:{format:'FORMAT',translate:'TRANSLATE'}}),
 country: setting.choice({default:'vi',title:'COUNTRY',displayAs:'picker',options:{"en": "EN", "vi": "VI", "fr": "FR", "pt": "PT", "ru": "RU", "de": "DE", "es": "ES", "tr": "TR", "id": "ID", "pl": "PL", "ja": "JA", "ko": "KO", "zh": "ZH"}}),
 lowercase: setting.boolean({default:true,title:'LOWER'}),
 accents: setting.boolean({default:false,title:'ACCENTS'}),
 romanize: setting.boolean({default:false,title:'ROMANIZE'}),
 punctuation: setting.boolean({default:false,title:'PUNCT'}),
 provider: setting.choice({default:'auto',title:'PROVIDER',subtitle:'PROVIDER_DETAIL',options:{auto:'AUTO',google:'GOOGLE',mymemory:'MYMEMORY',libre:'LIBRE'}}),
 runtime: setting.button({title:'RUNTIME',action:'reportRuntime'}),
 endpoint: setting.string({default:'',title:'ENDPOINT',displayAs:'url'}),
 apiKey: setting.string({default:'',title:'KEY',displayAs:'secret'})
});
