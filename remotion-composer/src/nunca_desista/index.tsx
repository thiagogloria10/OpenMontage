import React from "react";
import { Composition, registerRoot } from "remotion";
import { Nunca, TOTAL } from "./Nunca";
import { NuncaTexto, TOTAL_TEXTO } from "./NuncaTexto";
import { NuncaV3, TOTAL_V3 } from "./NuncaV3";
import { NuncaV5, TOTAL_V5 } from "./NuncaV5";

const Root: React.FC = () => (
  <>
    <Composition id="Nunca" component={Nunca} durationInFrames={Math.ceil(TOTAL * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NuncaTexto" component={NuncaTexto} durationInFrames={Math.ceil(TOTAL_TEXTO * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NuncaV3" component={NuncaV3} durationInFrames={Math.ceil(TOTAL_V3 * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NuncaV5" component={NuncaV5} durationInFrames={Math.ceil(TOTAL_V5 * 30)} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
