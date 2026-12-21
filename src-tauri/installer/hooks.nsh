; Escolha de idioma dentro da tela de boas-vindas, no lugar da janelinha do NSIS.
;
; O NSIS só troca o idioma no início (.onInit). Então a caixa "Idioma" da tela de
; boas-vindas reabre o instalador com /LANG=<id> e fecha o atual.
; Ordem usada para escolher o idioma ao abrir: /LANG=, depois o idioma salvo da
; última instalação (registro), depois o idioma do Windows (escolha do próprio NSIS).

; Substitui a janelinha do NSIS (chamada pelo .onInit do Tauri quando
; displayLanguageSelector está ligado) por uma escolha sem janela.
!macroundef MUI_LANGDLL_DISPLAY
!macro MUI_LANGDLL_DISPLAY
  !ifndef __UNINSTALL__
    Push $0
    Push $1
    ReadRegStr $0 "${MUI_LANGDLL_REGISTRY_ROOT}" "${MUI_LANGDLL_REGISTRY_KEY}" "${MUI_LANGDLL_REGISTRY_VALUENAME}"
    ${GetParameters} $1
    ClearErrors
    ${GetOptions} $1 "/LANG=" $1
    ${IfNot} ${Errors}
      StrCpy $0 $1
    ${EndIf}
    ${If} $0 != ""
      StrCpy $LANGUAGE $0
    ${EndIf}
    Pop $1
    Pop $0
  !endif
!macroend

; Idiomas na mesma ordem da caixa (ids do Windows).
!define DISPACE_LANG_IDS "1046 1033 1034 1036 2052 1025 1081 1057"

Var DiSpaceLangCombo
Var DiSpaceLangRestart

!define MUI_PAGE_CUSTOMFUNCTION_SHOW DiSpaceWelcomeShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE DiSpaceWelcomeLeave

Function DiSpaceWelcomeShow
  StrCpy $DiSpaceLangRestart ""

  ; Rótulo no idioma atual
  StrCpy $0 "Language:"
  ${If} $LANGUAGE == 1046
  ${OrIf} $LANGUAGE == 1034
    StrCpy $0 "Idioma:"
  ${ElseIf} $LANGUAGE == 1036
    StrCpy $0 "Langue :"
  ${ElseIf} $LANGUAGE == 2052
    StrCpy $0 "语言："
  ${ElseIf} $LANGUAGE == 1025
    StrCpy $0 "اللغة:"
  ${ElseIf} $LANGUAGE == 1081
    StrCpy $0 "भाषा:"
  ${ElseIf} $LANGUAGE == 1057
    StrCpy $0 "Bahasa:"
  ${EndIf}

  ; Abaixo do texto de boas-vindas (que vai até 175u; a página tem 193u)
  ${NSD_CreateLabel} 120u 179u 45u 10u $0
  Pop $1
  ; Cores fixas: MUI_TEXTCOLOR/MUI_BGCOLOR ainda não existem neste ponto do script
  SetCtlColors $1 "000000" "FFFFFF"

  ${NSD_CreateDropList} 165u 177u 130u 90u ""
  Pop $DiSpaceLangCombo
  ${NSD_CB_AddString} $DiSpaceLangCombo "Português (Brasil)"
  ${NSD_CB_AddString} $DiSpaceLangCombo "English"
  ${NSD_CB_AddString} $DiSpaceLangCombo "Español"
  ${NSD_CB_AddString} $DiSpaceLangCombo "Français"
  ${NSD_CB_AddString} $DiSpaceLangCombo "中文（简体）"
  ${NSD_CB_AddString} $DiSpaceLangCombo "العربية"
  ${NSD_CB_AddString} $DiSpaceLangCombo "हिन्दी"
  ${NSD_CB_AddString} $DiSpaceLangCombo "Bahasa Indonesia"

  ; Marca o idioma atual
  StrCpy $2 1
  ${Do}
    ${WordFind} "${DISPACE_LANG_IDS}" " " "+$2" $3
    ${If} $3 == $LANGUAGE
      IntOp $4 $2 - 1
      SendMessage $DiSpaceLangCombo ${CB_SETCURSEL} $4 0
      ${Break}
    ${EndIf}
    IntOp $2 $2 + 1
  ${LoopUntil} $2 > 8

  ${NSD_OnChange} $DiSpaceLangCombo DiSpaceLangChanged
FunctionEnd

Function DiSpaceLangChanged
  Pop $0
  SendMessage $DiSpaceLangCombo ${CB_GETCURSEL} 0 0 $1
  IntOp $1 $1 + 1
  ${WordFind} "${DISPACE_LANG_IDS}" " " "+$1" $2
  ${If} $2 != $LANGUAGE
    StrCpy $DiSpaceLangRestart $2
    ; Simula "Próximo" para cair no Leave, onde é seguro sair
    SendMessage $HWNDPARENT 0x408 1 0
  ${EndIf}
FunctionEnd

Function DiSpaceWelcomeLeave
  ${If} $DiSpaceLangRestart != ""
    Exec '"$EXEPATH" /LANG=$DiSpaceLangRestart'
    Quit
  ${EndIf}
FunctionEnd
