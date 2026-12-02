import SigninForm from "@/components/common/signinForm";
import AuthShell from "@/components/common/authShell";

const Page = async ({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) => {
    const { next } = await searchParams;
    return (
        <AuthShell>
            <SigninForm next={typeof next === "string" ? next : undefined} />
        </AuthShell>
    );
};

export default Page;