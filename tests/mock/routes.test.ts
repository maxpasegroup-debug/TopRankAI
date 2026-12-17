import { it, expect } from "vitest";
import * as browse from "@/app/api/student/mocks/route";
import * as revision from "@/app/api/student/mocks/revision/route";
import * as publish from "@/app/api/admin/mocks/route";

it("retires both learner and publisher endpoints, including starts and revision",()=>{
  for(const api of [browse,revision,publish]) {
    expect(api.GET().status).toBe(410);
    expect(api.POST().status).toBe(410);
  }
});
