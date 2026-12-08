import hant from './zh-Hant.js';
import hans from './zh-Hans.js';

export const dictionaries = { en: {}, 'zh-Hant': hant, 'zh-Hans': hans };
export const normalize = text => text.replace(/\s+/g, ' ').trim();
const renderedTemplates = new Map();
const language = () => typeof document === 'undefined' ? 'en' : document.documentElement.lang;

// Only for reviewed textContent sinks. Never parse, round, format or evaluate parameters.
export function t(key, params = {}, locale = language()) {
  const source = dictionaries[locale]?.[key] || key;
  const render = template => template.replace(/\{([a-zA-Z]\w*)\}/g, (all, name) => Object.hasOwn(params, name) ? String(params[name]) : all);
  const value = render(source);
  const record = { key, params: { ...params } };
  renderedTemplates.set(value, record);
  renderedTemplates.set(render(key), record);
  while (renderedTemplates.size > 512) renderedTemplates.delete(renderedTemplates.keys().next().value);
  return value;
}

export function translateTemplate(value, locale) {
  const record = renderedTemplates.get(value);
  return record ? t(record.key, record.params, locale) : null;
}
