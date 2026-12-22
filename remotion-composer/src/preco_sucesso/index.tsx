import React from "react";
import { Composition, registerRoot } from "remotion";
import { PrecoSucesso, FPS, TOTAL } from "./PrecoSucesso";
const Root: React.FC = () => <Composition id="PrecoSucesso" component={PrecoSucesso} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
