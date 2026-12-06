// src/components/Sitter.js
// La choriste assise (image fournie, vectorisée telle quelle) : casque, tablette, jambes croisées.
// Le dessin est découpé en groupes pour l'animation : le corps, le pied levé (qui bat doucement la mesure)
// et les quatre notes (qui montent et s'effacent l'une après l'autre).
// Repère du dessin : l'assise est à y = 1280, la semelle du pied posé à y = 1912 (viewBox 220 30 1430 1890).
import React from 'react';
import { ReactComponent as SitterSvg } from '../assets/sitter.svg';
import './Sitter.css';

export default function Sitter({ className = '' }) {
  return <SitterSvg className={`mc-sitter ${className}`.trim()} aria-hidden="true" focusable="false" />;
}
