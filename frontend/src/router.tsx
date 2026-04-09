import { Redirect, Route, Switch } from "wouter";
import { ShellLayout } from "@/screens/layout/shell-layout";
import { NotFoundPage } from "@/screens/pages/not-found-page";
import { WorkflowPage } from "@/screens/pages/workflow-page";

export function AppRouter() {
  return (
    <ShellLayout>
      <Switch>
        <Route path="/" component={WorkflowPage} />
        <Route path="/home">
          <Redirect to="/" />
        </Route>
        <Route component={NotFoundPage} />
      </Switch>
    </ShellLayout>
  );
}
