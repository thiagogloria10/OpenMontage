import React from "react";
import { Composition, registerRoot } from "remotion";
import { HabitosBase, FPS, TOTAL } from "./HabitosBase";
const Root: React.FC = () => <Composition id="HabitosBase" component={HabitosBase} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
