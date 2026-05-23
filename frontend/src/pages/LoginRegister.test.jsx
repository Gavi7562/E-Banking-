import { render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import LoginRegister from "./LoginRegister.jsx";

it("renders the login form", () => {
  render(
    <BrowserRouter>
      <AuthProvider>
        <LoginRegister />
      </AuthProvider>
    </BrowserRouter>
  );
  expect(screen.getByText("E-Bank")).toBeInTheDocument();
});
