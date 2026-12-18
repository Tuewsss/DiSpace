//! Fixed rules for parts of Windows and well-known caches, by path. A `*` component matches
//! any folder at that level (e.g. every Chrome profile).

use std::path::PathBuf;

use super::{Candidate, IconRef, KnownKind, Safety, Source};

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

struct Rule {
    base: Base,
    /// Below `base`, with `\` between components; empty for `base` itself.
    rel: &'static str,
    name: &'static str,
    kind: KnownKind,
    safety: Safety,
    note: &'static str,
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
    name: &'static str,
    kind: KnownKind,
    safety: Safety,
    note: &'static str,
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

const BROWSER_CACHE: &str = "O navegador recria o cache. Feche o navegador antes de limpar.";
const CHROME: &str = r"Google\Chrome\Application\chrome.exe";
const EDGE: &str = r"Microsoft\Edge\Application\msedge.exe";
const SHADER_CACHE: &str = "O driver de vídeo recria esses arquivos; os jogos podem demorar um pouco mais para abrir na primeira vez.";

/// More specific paths first: when two rules hit the same folder, the first one wins.
#[rustfmt::skip]
const RULES: &[Rule] = &[
    rule(SystemRoot, r"WinSxS", "Componentes do Windows", System, Keep,
        "O tamanho mostrado é maior que o real por causa de links. Para limpar, use a Limpeza de Disco do Windows."),
    rule(SystemRoot, r"System32", "Sistema do Windows", System, Keep,
        "Arquivos essenciais do Windows."),
    rule(SystemRoot, r"Installer", "Instaladores do Windows", System, Keep,
        "Necessários para atualizar e desinstalar programas."),
    rule(SystemRoot, r"SoftwareDistribution\Download", "Downloads do Windows Update", Cache, Safe,
        "Atualizações já baixadas; o Windows baixa de novo se precisar."),
    rule(SystemRoot, r"Temp", "Temporários do Windows", Cache, Safe,
        "Arquivos temporários; o que estiver em uso o Windows não deixa apagar."),
    rule(SystemRoot, r"Minidump", "Despejos de falha", Cache, Safe,
        "Registros de travamentos antigos."),
    rule(SystemRoot, r"MEMORY.DMP", "Despejo de memória", Cache, Safe,
        "Registro do último travamento grave."),
    rule(SystemRoot, r"", "Windows", System, Keep,
        "Arquivos do Windows. Não apague nada aqui pelo DiSpace."),
    rule(SystemDrive, r"pagefile.sys", "Arquivo de paginação", System, Keep,
        "Memória virtual do Windows. O tamanho é ajustado nas configurações avançadas do sistema."),
    rule(SystemDrive, r"hiberfil.sys", "Arquivo de hibernação", System, Keep,
        "Some se a hibernação for desligada (powercfg /h off)."),
    rule(SystemDrive, r"swapfile.sys", "Arquivo de troca", System, Keep,
        "Usado pelos apps da Microsoft Store."),
    rule(SystemDrive, r"$Recycle.Bin", "Lixeira", System, Keep,
        "Para liberar esse espaço, esvazie a Lixeira pelo Windows."),
    rule(SystemDrive, r"System Volume Information", "Pontos de restauração", System, Keep,
        "Gerencie em Proteção do sistema, no Painel de Controle."),
    rule(SystemDrive, r"Windows.old", "Windows anterior", System, Caution,
        "Cópia da versão anterior do Windows. Remova pela Limpeza de Disco do Windows."),
    rule(ProgramData, r"Microsoft\Windows\WER", "Relatórios de erro", Cache, Safe,
        "Relatórios de falhas já enviados ou antigos."),
    rule(LocalAppData, r"CrashDumps", "Despejos de falha", Cache, Safe,
        "Registros de travamentos de programas."),
    rule(LocalAppData, r"Temp", "Temporários", Cache, Safe,
        "Arquivos temporários; o que estiver em uso o Windows não deixa apagar."),
    rule(Temp, r"", "Temporários", Cache, Safe,
        "Arquivos temporários; o que estiver em uso o Windows não deixa apagar."),
    rule(LocalAppData, r"Microsoft\Windows\INetCache", "Cache da internet", Cache, Safe,
        "Cache de páginas e downloads do Windows."),
    rule(LocalAppData, r"Google\Chrome\User Data\*\Cache", "Cache do Chrome", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Google\Chrome\User Data\*\Code Cache", "Cache de código do Chrome", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Google\Chrome\User Data\*\GPUCache", "Cache de GPU do Chrome", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, CHROME),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\Cache", "Cache do Edge", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\Code Cache", "Cache de código do Edge", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Microsoft\Edge\User Data\*\GPUCache", "Cache de GPU do Edge", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFilesX86, EDGE),
    rule(LocalAppData, r"Mozilla\Firefox\Profiles\*\cache2", "Cache do Firefox", Cache, Safe, BROWSER_CACHE)
        .icon(ProgramFiles, r"Mozilla Firefox\firefox.exe"),
    rule(AppData, r"discord\Cache", "Cache do Discord", Cache, Safe,
        "O Discord recria o cache. Feche o Discord antes de limpar.")
        .icon(LocalAppData, r"Discord\app.ico"),
    rule(LocalAppData, r"NVIDIA\DXCache", "Cache de shaders da NVIDIA", Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"NVIDIA\GLCache", "Cache de shaders da NVIDIA", Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"AMD\DxCache", "Cache de shaders da AMD", Cache, Safe, SHADER_CACHE),
    rule(LocalAppData, r"D3DSCache", "Cache de shaders do DirectX", Cache, Safe, SHADER_CACHE),
];

/// Every rule, with its base resolved by `base`; rules whose base is unknown are left out.
pub fn candidates_with(base: impl Fn(Base) -> Option<PathBuf>) -> Vec<Candidate> {
    RULES
        .iter()
        .filter_map(|rule| {
            let mut path = base(rule.base)?;
            path.extend(rule.rel.split('\\').filter(|c| !c.is_empty()));
            let mut candidate = Candidate::new(path, rule.name, rule.kind, Source::Rule)
                .safety(rule.safety, rule.note);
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
        assert!(
            RULES
                .iter()
                .all(|r| !r.note.is_empty() && !r.name.is_empty())
        );
    }
}
