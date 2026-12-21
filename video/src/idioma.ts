// O site escolhe o idioma pelo <html lang> (site/src/lib/i18n.ts). A página do Remotion não é
// pt-BR, então isto roda antes de qualquer import do site, para os nomes do mockDisk saírem em português.
document.documentElement.lang = "pt-BR";
