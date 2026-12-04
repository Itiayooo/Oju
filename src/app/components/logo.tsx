import Link from "next/link";

export default function Logo() {
    return (
        <Link className="logo" href="/">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                    d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="3.2" fill="currentColor" />
            </svg>
            Oju
        </Link>
    );
}