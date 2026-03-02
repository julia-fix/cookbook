import {
  Container,
  Text,
  Title,
} from "@mantine/core";
import type { ReactNode } from "react";

type AppShellProps = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function AppShell({ title, description, children }: AppShellProps) {
  return (
    <Container size="md">
      <Title order={1}>{title}</Title>
      <Text c="dimmed" mt="sm">
        {description}
      </Text>
      {children}
    </Container>
  );
}
