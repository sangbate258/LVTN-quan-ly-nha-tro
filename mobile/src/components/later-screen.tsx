import { Body, Screen } from '@/components/auth-ui';

export function LaterScreen({ title }: { title: string }) {
  return <Screen title={title}><Body>Sẽ có ở nhóm sau</Body></Screen>;
}
