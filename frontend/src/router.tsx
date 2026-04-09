import { Redirect, Route, Switch } from "wouter";
import { ShellLayout } from "@/screens/layout/shell-layout";
import { DashboardPage } from "@/screens/pages/dashboard-page";
import { LibraryPage } from "@/screens/pages/library-page";
import { NotFoundPage } from "@/screens/pages/not-found-page";

export function AppRouter() {
  return (
    <ShellLayout>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/library" component={LibraryPage} />
        <Route path="/home">
          <Redirect to="/" />
        </Route>
        <Route component={NotFoundPage} />
      </Switch>
    </ShellLayout>
  );
}
