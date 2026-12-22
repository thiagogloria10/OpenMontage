import React from "react";
import { Composition, registerRoot } from "remotion";
import { MomentoPerfeito, FPS, TOTAL } from "./MomentoPerfeito";
const Root: React.FC = () => <Composition id="MomentoPerfeito" component={MomentoPerfeito} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
