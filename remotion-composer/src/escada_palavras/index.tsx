import React from "react";
import { Composition, registerRoot } from "remotion";
import { EscadaPalavras, FPS, TOTAL } from "./EscadaPalavras";
const Root: React.FC = () => <Composition id="EscadaPalavras" component={EscadaPalavras} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
