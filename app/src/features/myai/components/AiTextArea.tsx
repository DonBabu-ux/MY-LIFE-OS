import React from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@design";
import { Text } from "../../../components";

export type AiTextAreaProps = Omit<TextInputProps, "style"> & {
  label?: string;
  minHeight?: number;
};

/** Multiline input for source text and editable AI output. */
export const AiTextArea: React.FC<AiTextAreaProps> = ({
  label,
  minHeight = 140,
  placeholderTextColor,
  ...rest
}) => {
  const theme = useTheme();
  return (
    <View>
      {label ? (
        <Text variant="captionStrong" color="textMuted" style={{ marginBottom: theme.spacing.sm }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        {...rest}
        multiline
        textAlignVertical="top"
        placeholderTextColor={placeholderTextColor ?? theme.colors.textSubtle}
        style={{
          minHeight,
          padding: theme.spacing.md,
          borderRadius: theme.radii.md,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          color: theme.colors.text,
          fontSize: theme.typography.body.fontSize,
          lineHeight: theme.typography.body.lineHeight,
        }}
      />
    </View>
  );
};
