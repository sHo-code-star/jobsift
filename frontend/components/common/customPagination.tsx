import { cn } from "@/lib/utils";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "../ui/pagination";

type PaginationProps = {
    currentPage: number;
    totalPages: number;
    uri: string;
    // The page's current search params (filters), kept on every page link.
    query?: Record<string, string | undefined>;
};

const allowedParams = [
    "title",
    "location",
    "jobCategory",
    "jobType",
    "experienceLevel",
    "id",
    "page",
];

const disabledLink = "pointer-events-none opacity-50";

const CustomPagination: React.FC<PaginationProps> = ({
    currentPage,
    totalPages,
    uri,
    query = {},
}) => {
    // Every link stays within 1..lastPage, whatever page the URL asked for.
    const lastPage = Math.max(1, Math.floor(totalPages) || 1);
    const page = Math.min(lastPage, Math.max(1, Math.floor(currentPage) || 1));
    const clamp = (target: number) => Math.min(lastPage, Math.max(1, target));

    const href = (target: number) => {
        const params = new URLSearchParams();
        for (const key of allowedParams) {
            const value = query[key];
            if (value) params.set(key, value);
        }
        params.set("page", String(clamp(target)));
        return `${uri}/?${params.toString()}`;
    };

    const startPage = Math.max(1, page - 1);
    const endPage = Math.min(lastPage, page + 1);
    const pageNumbers = [];
    for (let i = startPage; i <= endPage; i++) pageNumbers.push(i);

    const onFirst = page <= 1;
    const onLast = page >= lastPage;

    return (
        <Pagination className="mt-12">
            <PaginationContent>
                <PaginationItem>
                    <PaginationPrevious
                        href={href(page - 1)}
                        aria-disabled={onFirst}
                        tabIndex={onFirst ? -1 : undefined}
                        className={cn(onFirst && disabledLink)}
                    />
                </PaginationItem>

                {startPage > 1 && (
                    <>
                        <PaginationItem>
                            <PaginationLink href={href(1)}>1</PaginationLink>
                        </PaginationItem>
                        {startPage > 2 && (
                            <PaginationItem>
                                <PaginationEllipsis />
                            </PaginationItem>
                        )}
                    </>
                )}

                {pageNumbers.map((num) => (
                    <PaginationItem key={num}>
                        <PaginationLink href={href(num)} isActive={page === num}>
                            {num}
                        </PaginationLink>
                    </PaginationItem>
                ))}

                {endPage < lastPage && (
                    <>
                        {endPage < lastPage - 1 && (
                            <PaginationItem>
                                <PaginationEllipsis />
                            </PaginationItem>
                        )}
                        <PaginationItem>
                            <PaginationLink href={href(lastPage)}>
                                {lastPage}
                            </PaginationLink>
                        </PaginationItem>
                    </>
                )}

                <PaginationItem>
                    <PaginationNext
                        href={href(page + 1)}
                        aria-disabled={onLast}
                        tabIndex={onLast ? -1 : undefined}
                        className={cn(onLast && disabledLink)}
                    />
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
};

export default CustomPagination;