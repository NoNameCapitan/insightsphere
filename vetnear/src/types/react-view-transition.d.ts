// React 19.3 (bundled with Next 16) ships <ViewTransition>; @types/react 18 in
// this project does not describe it yet. Only the props we use are typed.
import "react";

declare module "react" {
  type ViewTransitionClass = string | Record<string, string>;
  export interface ViewTransitionProps {
    name?: string;
    enter?: ViewTransitionClass;
    exit?: ViewTransitionClass;
    update?: ViewTransitionClass;
    share?: ViewTransitionClass;
    default?: ViewTransitionClass;
    children?: ReactNode;
  }
  export const ViewTransition: (props: ViewTransitionProps) => ReactElement | null;
}
