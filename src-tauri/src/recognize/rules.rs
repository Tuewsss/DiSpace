//! Fixed rules for parts of Windows and well-known caches, by path. A `*` component matches
//! any folder at that level (e.g. every Chrome profile).

use std::path::PathBuf;

use super::{Candidate, IconRef, KnownKind, Safety, Source};
use crate::lang;

/// Folder a rule starts from, resolved from the environment when recognition runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Base {
    SystemRoot,
    SystemDrive,
    LocalAppData,
    AppData,
    ProgramData,
    Temp,
    ProgramFiles,
    ProgramFilesX86,
}

impl Base {
    fn resolve(self) -> Option<PathBuf> {
        let var = match self {
            Base::SystemRoot => "SystemRoot",
            Base::SystemDrive => "SystemDrive",
            Base::LocalAppData => "LOCALAPPDATA",
            Base::AppData => "APPDATA",
            Base::ProgramData => "ProgramData",
            Base::Temp => "TEMP",
            Base::ProgramFiles => "ProgramFiles",
            Base::ProgramFilesX86 => "ProgramFiles(x86)",
        };
        let value = std::env::var_os(var)?;
        let mut path = PathBuf::from(value);
        if self == Base::SystemDrive {
            // "C:" alone means "current folder on C:"; the rules want the drive root.
            path.push("\\");
        }
        Some(path)
    }
}

/// A text in Portuguese and in English.
type Text = (&'static str, &'static str);

struct Rule {
    base: Base,
    /// Below `base`, with `\` between components; empty for `base` itself.
    rel: &'static str,
    name: Text,
    kind: KnownKind,
    safety: Safety,
    note: Text,
    /// The program whose icon the item shows (the browser of a browser cache).
    icon: Option<(Base, &'static str)>,
}

impl Rule {
    const fn icon(mut self, base: Base, rel: &'static str) -> Rule {
        self.icon = Some((base, rel));
        self
    }
}

const fn rule(
    base: Base,
    rel: &'static str,
    name: Text,
    kind: KnownKind,
    safety: Safety,
    note: Text,
) -> Rule {
    Rule {
        base,
        rel,
        name,
        kind,
        safety,
        note,
        icon: None,
    }
}

use Base::{
    AppData, LocalAppData, ProgramData, ProgramFiles, ProgramFilesX86, SystemDrive, SystemRoot,
    Temp,
};
use KnownKind::{Cache, System};
use Safety::{Caution, Keep, Safe};

const BROWSER_CACHE: Text = (
    "O navegador recria o cache. Feche o navegador antes de limpar.",
    "The browser recreates the cache. Close the browser before cleaning.",
);
const CHROME: &str = r"Google\Chrome\Application\chrome.exe";
const EDGE: &str = r"Microsoft\Edge\Application\msedge.exe";
const SHADER_CACHE: Text = (
    "O driver de vídeo recria esses arquivos; os jogos podem demorar um pouco mais para abrir na primeira vez.",
    "The graphics driver recreates these files; games may take a little longer to open the first time.",
);
const TEMP_NOTE: Text = (
    "Arquivos temporários; o que estiver em uso o Windows não deixa apagar.",
    "Temporary files; Windows won't let anything in use be deleted.",
);
const TEMP: Text = ("Temporários", "Temporary files");
const CRASH_DUMPS: Text = ("Despejos de falha", "Crash dumps");
const NVIDIA_SHADERS: Text = ("Cache de shaders da NVIDIA", "NVIDIA shader cache");

/// More specific paths first: when two rules hit the same folder, the first one wins.
#[rustfmt::skip]
const RULES: &[Rule] = &[
    rule(SystemRoot, r"WinSxS", ("Componentes do Windows", "Windows components"), System, Keep,
        ("O tamanho mostrado é maior que o real por causa de links. Para limpar, use a Limpeza de Disco do Windows.",
         "The size shown is larger than the real one because of links. To clean it, use Windows Disk Cleanup.")),
    rule(SystemRoot, r"System32", ("Sistema do Windows", "Windows system"), System, Keep,
        ("Arquivos essenciais do Windows.", "Essential Windows files.")),
    rule(SystemRoot, r"Installer", ("Instaladores do Windows", "Windows installers"), System, Keep,
        ("Necessários para atualizar e desinstalar programas.", "Needed to update and uninstall programs.")),
    rule(SystemRoot, r"SoftwareDistribution\Download", ("Downloads do Windows Update", "Windows Update downloads"), Cache, Safe,
        ("Atualizações já baixadas; o Windows baixa de novo se precisar.",
         "Updates already downloaded; Windows downloads them again if needed.")),
    rule(SystemRoot, r"Temp", ("Temporários do Windows", "Windows temporary files"), Cache, Safe, TEMP_NOTE),
    rule(SystemRoot, r"Minidump", CRASH_DUMPS, Cache, Safe,
        ("Registros de travamentos antigos.", "Records of old crashes.")),
    rule(SystemRoot, r"MEMORY.DMP", ("Despejo de memória", "Memory dump"), Cache, Safe,
        ("Registro do último travamento grave.", "Record of the last serious crash.")),
    rule(SystemRoot, r"", ("Windows", "Windows"), System, Keep,
        ("Arquivos do Windows. Não apague nada aqui pelo DiSpace.",
         "Windows files. Don't delete anything here with DiSpace.")),
    rule(SystemDrive, r"pagefile.sys", ("Arquivo de paginação", "Page file"), System, Keep,
        ("Memória virtual do Windows. O tamanho é ajustado nas configurações avançadas do sistema.",
         "Windows virtual memory. Its size is set in the advanced system settings.")),
    rule(SystemDrive, r"hiberfil.sys", ("Arquivo de hibernação", "Hibernation file"), System, Keep,
        ("Some se a hibernação for desligada (powercfg /h off).",
         "Goes away if hibernation is turned off (powercfg /h off).")),
    rule(SystemDrive, r"swapfile.sys", ("Arquivo de troca", "Swap file"), System, Keep,
        ("Usado pelos apps da Microsoft Store.", "Used by Microsoft Store apps.")),
    rule(SystemDrive, r"$Recycle.Bin", ("Lixeira", "Recycle Bin"), System, Keep,
        ("Para liberar esse espaço, esvazie a Lixeira pelo Windows.",
         "To free this space, empty the Recycle Bin in Windows.")),
    rule(SystemDrive, r"System Volume Information", ("Pontos de restauração", "Restore points"), System, Keep,
        ("Gerencie em Proteção do sistema, no Painel de Controle.",
         "Manage them in System Protection, in the Control Panel.")),
    rule(SystemDrive, r"Windows.old", ("Windows anterior", "Previous Windows"), System, Caution,
        ("Cópia da versão anterior do Windows. Remova pela Limpeza de Disco do Windows.",
         "Copy of the previous version of Windows. Remove it with Windows Disk Cleanup.")),
    rule(ProgramData, r"Microsoft\Windows\WER", ("Relatórios de erro", "Error reports"), Cache, Safe,
        ("Relatórios de falhas já enviados ou antigos.", "Crash reports already sent or old.")),
    rule(LocalAppData, r"CrashDumps", CRASH_DUMPS, Cache, Safe,
        ("Registros de travamentos de programas.", "Records of program crashes.")),
    rule(LocalAppData, r"Temp", TEMP, Cache, Safe, TEMP_NOTE),
    rule(Temp, r"", TEMP, Cache, Safe, TEMP_NOTE),
    rule(LocalAppData, r"Microsoft\Windows\INetCache", ("Cache da internet", "Internet cache"), Cache, Safe,
        ("Cache de páginas e downloads do Windows.", "Windows cache of pages and downloads.")),
    rule(LocalAppData, r"Google\Chrome\User Data\*\Cache", ("Cache do Chrome", "Chrome cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Google\Chrome\User Data\*\Code Cache", ("Cache de código do Chrome", "Chrome code cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Google\Chrome\User Data\*\GPUCache", ("Cache de GPU do Chrome", "Chrome GPU cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\Cache", ("Cache do Edge", "Edge cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\Code Cache", ("Cache de código do Edge", "Edge code cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\GPUCache", ("Cache de GPU do Edge", "Edge GPU cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Mozilla\Firefox\Profiles\*\cache2", ("Cache do Firefox", "Firefox cache"), Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, r"Mozilla Firefox\firefox.exe"),
    rule(AppData, r"discord\Cache", ("Cache do Discord", "Discord cache"), Cache, Safe,
        ("O Discord recria o cache. Feche o Discord antes de limpar.",
         "Discord recreates the cache. Close Discord before cleaning."))
        .icon(LocalAppData, r"Discord\app.ico"),
    rule(LocalAppData, r"NVIDIA\DXCache", NVIDIA_SHADERS, Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"NVIDIA\GLCache", NVIDIA_SHADERS, Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"AMD\DxCache", ("Cache de shaders da AMD", "AMD shader cache"), Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"D3DSCache", ("Cache de shaders do DirectX", "DirectX shader cache"), Cache, Safe, SHADER_CACHE),
];

/// Every rule, with its base resolved by `base`; rules whose base is unknown are left out.
/// Names and notes are in the current language.
pub fn candidates_with(base: impl Fn(Base) -> Option<PathBuf>) -> Vec<Candidate> {
    let lang = lang::current();
    RULES
        .iter()
        .filter_map(|rule| {
            let mut path = base(rule.base)?;
            path.extend(rule.rel.split('\\').filter(|c| !c.is_empty()));
            let (name_pt, name_en) = rule.name;
            let (note_pt, note_en) = rule.note;
            let mut candidate =
                Candidate::new(path, lang.pick(name_pt, name_en), rule.kind, Source::Rule)
                    .safety(rule.safety, lang.pick(note_pt, note_en));
            candidate.icon = rule
                .icon
                .and_then(|(icon_base, rel)| Some(IconRef::new(base(icon_base)?.join(rel))));
            Some(candidate)
        })
        .collect()
}

/// Every rule, resolved from the environment of this process.
pub fn candidates() -> Vec<Candidate> {
    candidates_with(Base::resolve)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::*;

    #[test]
    fn resolves_bases_and_leaves_out_unknown_ones() {
        let found = candidates_with(|base| match base {
            Base::SystemRoot => Some(PathBuf::from(r"C:\Windows")),
            _ => None,
        });
        assert!(!found.is_empty());
        assert!(found.iter().all(|c| c.path.starts_with(r"C:\Windows")));
        let winsxs = found
            .iter()
            .find(|c| c.path == Path::new(r"C:\Windows\WinSxS"))
            .expect("WinSxS");
        assert_eq!(
            (winsxs.kind, winsxs.safety),
            (KnownKind::System, Safety::Keep)
        );
        let windows = found
            .iter()
            .find(|c| c.path == Path::new(r"C:\Windows"))
            .expect("Windows itself");
        assert_eq!(windows.name, "Windows");
        let update = found
            .iter()
            .find(|c| c.path.ends_with(r"SoftwareDistribution\Download"))
            .expect("Windows Update");
        assert_eq!(update.safety, Safety::Safe);
    }

    #[test]
    fn every_rule_explains_itself() {
        let filled = |(pt, en): Text| !pt.is_empty() && !en.is_empty();
        assert!(RULES.iter().all(|r| filled(r.note) && filled(r.name)));
    }
}
