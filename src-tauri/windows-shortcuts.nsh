!macro ATE_REPAIR_SHORTCUT LINK
  Delete "${LINK}"
  CreateShortCut "${LINK}" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "${LINK}"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Fix empty or stale paths on upgrades, even when Tauri's old-target
  ; migration cannot match the old link. Keep the fresh Desktop option and /NS.
  ${If} $NoShortcutMode <> 1
    SetOutPath "$INSTDIR"
    !if "${STARTMENUFOLDER}" != ""
      ${If} ${FileExists} "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk"
        !insertmacro ATE_REPAIR_SHORTCUT "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk"
      ${EndIf}
    !endif
    ${If} ${FileExists} "$SMPROGRAMS\${PRODUCTNAME}.lnk"
      !insertmacro ATE_REPAIR_SHORTCUT "$SMPROGRAMS\${PRODUCTNAME}.lnk"
    ${EndIf}
    ${If} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
      !insertmacro ATE_REPAIR_SHORTCUT "$DESKTOP\${PRODUCTNAME}.lnk"
    ${EndIf}
  ${EndIf}
!macroend
