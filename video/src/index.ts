// A ordem importa: o idioma tem que ser definido antes de o site (mockDisk) ser carregado.
import "./idioma";
import "./fontes";
import { registerRoot } from "remotion";
import { Raiz } from "./Raiz";

registerRoot(Raiz);
