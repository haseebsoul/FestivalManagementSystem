import {beforeEach,describe,expect,it,vi} from "vitest";
import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {apiRequest} from "../../../services/api";
import VenuesPage from "./VenuesPage";
vi.mock("../../../services/api",()=>({apiRequest:vi.fn()}));
vi.mock("../../../layouts/dashboard/DashboardLayout",()=>({default:({children})=><div>{children}</div>}));
describe("VenuesPage",()=>{beforeEach(()=>{vi.clearAllMocks();apiRequest.mockResolvedValue({success:true,data:[]});});it("loads and creates a venue",async()=>{render(<VenuesPage/>);await screen.findByText("No venues yet");fireEvent.change(screen.getByLabelText("Venue code"),{target:{value:"HALL-A"}});fireEvent.change(screen.getByLabelText("Venue name"),{target:{value:"Main Hall"}});fireEvent.change(screen.getByLabelText("Location"),{target:{value:"North Campus"}});fireEvent.change(screen.getByLabelText("Capacity"),{target:{value:"120"}});fireEvent.click(screen.getByRole("button",{name:"Create venue"}));await waitFor(()=>expect(apiRequest).toHaveBeenCalledWith("/task3/scheduling/venues",expect.objectContaining({method:"POST",body:expect.objectContaining({code:"HALL-A",name:"Main Hall",location:"North Campus",capacity:120})})));});});
