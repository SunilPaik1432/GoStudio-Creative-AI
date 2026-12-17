# Version 1 verification

| Requirement | Implementation | Evidence |
| --- | --- | --- |
| Six allowed endpoints | resolveImageModel before persistence and again before paid execution | Routing tests and mocked subscription |
| Generation and editing | SDK text-to-image task, pinned endpoint, image_urls for edits | Request mapping and upload tests |
| Follow-ups | Revalidate stored approval, reject legacy remote resumes | Integration tests |
| Local and Version 2 | Existing local tools and storage retained, cloud modality gate | Source review |
| Reviewer protection | Next proxy, origin check, persistent attempt slots | Offline verification in TEST_REPORT.md |
| Submission | Key expires 24 Dec 2026, deadline 25 Dec | Live evidence and hosting pending |
