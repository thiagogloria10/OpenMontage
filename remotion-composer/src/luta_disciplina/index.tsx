import React from "react";
import { Composition, registerRoot } from "remotion";
import { LutaDisciplina, FPS, TOTAL } from "./LutaDisciplina";
const Root: React.FC = () => <Composition id="LutaDisciplina" component={LutaDisciplina} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
