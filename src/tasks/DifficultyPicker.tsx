import { Segments } from "../components/Segments";
import { DifficultyBadge } from "./DifficultyBadge";
import { difficultyLabels, type Difficulty } from "./model";

export function DifficultyPicker({
  value,
  onChange,
  disabled,
}: {
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  disabled?: boolean;
}) {
  return (
    <Segments
      label="Сложность"
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={(Object.keys(difficultyLabels) as Difficulty[]).map(
        (difficulty) => ({
          value: difficulty,
          label: `Сложность: ${difficultyLabels[difficulty]}`,
          content: <DifficultyBadge difficulty={difficulty} labelSize={13} />,
        }),
      )}
    />
  );
}
