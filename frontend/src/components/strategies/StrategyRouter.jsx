import { PomodoroTimer } from "../PomodoroTimer.jsx";
import { EisenhowerBoard } from "../EisenhowerBoard.jsx";
import {
  TwoMinuteSparkEngine,
  EatTheFrogEngine,
  FlowtimeWaveEngine,
  FiveSecondLaunchEngine,
  UglyFirstDraftEngine,
} from "./FocusEngines.jsx";
import {
  TimeBlockingEngine,
  IvyLeeLadderEngine,
  OneThreeFiveEngine,
} from "./PlanningEngines.jsx";
import {
  MoscowTriageEngine,
  AbcdeRankEngine,
  MindSweepEngine,
} from "./PrioritizingEngines.jsx";
import { WoopWizardEngine, EnergyBatchingEngine } from "./MindsetEngines.jsx";
import {
  BehavioralActivationEngine,
  OppositeActionEngine,
  SelfCompassionEngine,
  ControlCircleEngine,
  Grounding54321Engine,
  NonZeroDayEngine,
  CognitiveDefusionEngine,
  FearSettingEngine,
  ValuesCompassEngine,
  WorryTimeVaultEngine,
} from "./ResilienceEngines.jsx";

/**
 * Dispatches ALL 15 strategies to their own UNIQUE interactive engine —
 * zero repetitive generic forms!
 */
export function StrategyRouter({
  frameworkId,
  session,
  activeTaskLabel,
  onSaveData,
  onLogFocusBlock,
}) {
  const key = `${session.id}-${frameworkId}`;
  const common = {
    coreFocus: session.coreFocus,
    initialData: session.frameworkData,
    onSave: onSaveData,
    onLogBlock: onLogFocusBlock,
  };

  switch (frameworkId) {
    case "pomodoro":
      return (
        <PomodoroTimer
          key={key}
          defaultLabel={activeTaskLabel || session.coreFocus}
          defaultPreset="classic"
          frameworkId="pomodoro"
          sessionId={session.id}
          onCompleteBlock={onLogFocusBlock}
        />
      );
    case "two_minute_rule":
      return <TwoMinuteSparkEngine key={key} {...common} />;
    case "eat_the_frog":
      return <EatTheFrogEngine key={key} {...common} />;
    case "eisenhower":
      return <EisenhowerBoard key={key} {...common} />;
    case "time_blocking":
      return <TimeBlockingEngine key={key} {...common} />;
    case "ivy_lee":
      return <IvyLeeLadderEngine key={key} {...common} />;
    case "one_three_five":
      return <OneThreeFiveEngine key={key} {...common} />;
    case "moscow":
      return <MoscowTriageEngine key={key} {...common} />;
    case "abcde":
      return <AbcdeRankEngine key={key} {...common} />;
    case "woop":
      return <WoopWizardEngine key={key} {...common} />;
    case "five_second_launch":
      return <FiveSecondLaunchEngine key={key} {...common} />;
    case "ugly_first_draft":
      return <UglyFirstDraftEngine key={key} {...common} />;
    case "mind_sweep":
      return <MindSweepEngine key={key} {...common} />;
    case "energy_batching":
      return <EnergyBatchingEngine key={key} {...common} />;
    case "flowtime":
      return <FlowtimeWaveEngine key={key} {...common} />;
    case "behavioral_activation":
      return <BehavioralActivationEngine key={key} {...common} />;
    case "opposite_action":
      return <OppositeActionEngine key={key} {...common} />;
    case "self_compassion":
      return <SelfCompassionEngine key={key} {...common} />;
    case "control_circle":
      return <ControlCircleEngine key={key} {...common} />;
    case "grounding_54321":
      return <Grounding54321Engine key={key} {...common} />;
    case "non_zero_day":
      return <NonZeroDayEngine key={key} {...common} />;
    case "cognitive_defusion":
      return <CognitiveDefusionEngine key={key} {...common} />;
    case "fear_setting":
      return <FearSettingEngine key={key} {...common} />;
    case "values_compass":
      return <ValuesCompassEngine key={key} {...common} />;
    case "worry_time":
      return <WorryTimeVaultEngine key={key} {...common} />;
    default:
      return (
        <PomodoroTimer
          key={key}
          defaultLabel={activeTaskLabel || session.coreFocus}
          defaultPreset="classic"
          frameworkId="pomodoro"
          sessionId={session.id}
          onCompleteBlock={onLogFocusBlock}
        />
      );
  }
}
