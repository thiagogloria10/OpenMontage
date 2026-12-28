import React from "react";
import { Composition, registerRoot } from "remotion";
import { UniversoDevolve, FPS, TOTAL } from "./UniversoDevolve";
const Root: React.FC = () => <Composition id="UniversoDevolve" component={UniversoDevolve} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
