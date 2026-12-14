import { Eta } from "eta";

const eta = new Eta({ views: `${import.meta.dir}/pages` });

export function renderSuccess(): string {
  return eta.render("oauth", {
    variant: "success",
    heading: "You're all set!",
    subtext:
      "Anchor Me is authorised — you can close this tab and head back to Slack.",
  });
}

export function renderFailure(): string {
  return eta.render("oauth", {
    variant: "error",
    heading: "Something went wrong",
    subtext:
      "We couldn't finish authorising Anchor Me. Head back to Slack and run /anchor-me to try again.",
  });
}
