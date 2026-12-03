// Tier 1 only — pure logic, zero DOM. Tree-shake friendly.
export {
  parseQuestion,
  isQuestionLike,
  isNormalizedQuestion,
} from './helpers/parsers';

export {
  normalizeQuestion,
  normalizeBatch,
  type MalformedRowReport,
  type NormalizeOptions,
} from './helpers/normalizer';

export {
  parseFigure,
  parsePolygonPoints,
  type FigurePoint,
  type FigureLine,
  type FigurePanel,
  type FigureSpec,
} from './helpers/figure-content';

export {
  validateAnswer,
  matchesDistractor,
} from './helpers/validators';

export {
  buildChoicePool,
  shuffleChoices,
  type ChoiceBuilderOptions,
} from './helpers/choice-builder';

export {
  formatCurrency,
  formatAnswerForDisplay,
  formatCoinCountForScreenReader,
  type CurrencyFormatOptions,
} from './helpers/formatters';

export {
  isValidSkillId,
  matchesGradeFilter,
  type GradeFilter,
} from './helpers/skill-utils';

export {
  computeCoinTotal,
  COIN_VALUES_USD,
  COIN_VALUES_CAD,
} from './helpers/computers/money';

export {
  CAD_BILL_VALUES,
  USD_BILL_VALUES,
  cleanBills,
  moneyCurrency,
} from './helpers/money-bills';

export { parseInputAnswer } from './helpers/input-parser';

export {
  parseMathExpression,
  type MathLayout,
  type StackedMathLayout,
  type LongDivisionLayout,
} from './helpers/stacked-math';

export { stackSum, type StackSum } from './helpers/stack-sum';

export type {
  NormalizedQuestion,
  MoneyQuestion,
  MoneyContent,
  MoneyContentUSD,
  MoneyContentCAD,
  CADBillValue,
  USDBillValue,
  BillValue,
  TextOnlyQuestion,
  GeometryAttributesQuestion,
  GeometryAttributesContent,
  GeometryClassifyQuestion,
  GeometryClassifyContent,
  GeometryPropertiesQuestion,
  GeometryPropertiesContent,
  PythagoreanQuestion,
  PythagoreanContent,
  GeometryAreaQuestion,
  GeometryAreaContent,
  GeometryAnglesQuestion,
  GeometryAnglesContent,
  GeometryPerimeterQuestion,
  GeometryPerimeterContent,
  GeometryCircumferenceQuestion,
  GeometryCircumferenceContent,
  GeometryAngleClassifyQuestion,
  GeometryAngleClassifyContent,
  GeometryCirclePartsQuestion,
  GeometryCirclePartsContent,
  GeometryFaceIdentifyQuestion,
  GeometryFaceIdentifyContent,
  GeometryIdentifyQuestion,
  GeometryIdentifyContent,
  GeometrySymmetryQuestion,
  GeometrySymmetryContent,
  GeometryFigureQuestion,
  GeometryClassifyTriangleQuestion,
  GeometryClassifyTriangleContent,
  GeometryVolumeQuestion,
  GeometryVolumeContent,
  GeometrySurfaceAreaQuestion,
  GeometrySurfaceAreaContent,
  GeometryCircleConvertQuestion,
  GeometryCircleConvertContent,
  DataGraphQuestion,
  DataGraphContent,
  MultiplicationVisualQuestion,
  MultiplicationVisualContent,
  FractionConceptQuestion,
  FractionConceptContent,
  FractionModelsQuestion,
  FractionNumberLineQuestion,
  TimeQuestion,
  TimeContent,
  PatternQuestion,
  PatternContent,
  CoordinateDistanceQuestion,
  CoordinateDistanceContent,
  MoneyBudgetAdjustQuestion,
  MoneyBudgetAdjustContent,
  Base10BlocksQuestion,
  Base10BlocksContent,
  Base10Blocks,
  QuestionFormat,
  Choice,
  Distractor,
  AnswerValue,
  ValidationResult,
  Currency,
  USDCoinName,
  CADCoinName,
  CoinName,
  GradeBand,
  SkillId,
  ToolName,
  AnsweredDetail,
} from './types';

export { SCHEMA_VERSION, ParseError, NormalizeError } from './types';
