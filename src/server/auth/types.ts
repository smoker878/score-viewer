import type { Bindings } from "../lib/config";
import type { Auth } from "./service";

type Session = Auth["$Infer"]["Session"];

export type AppEnv = {
    Bindings: Bindings;
    Variables: {
        user: Session["user"];
        session: Session["session"];
        requestId: string;
    };
};

export type { Auth };
