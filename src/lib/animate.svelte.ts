export type AnimateOnScrollParams = {
	visibleClass?: string;
	exitClass?: string;
	threshold?: number | number[];
	rootMargin?: string;
	once?: boolean;
	onExit?: (node: Element) => void;
	onEnter?: (node: Element) => void;
};

export function animateOnScroll(node: Element, params: AnimateOnScrollParams = {}) {
	let {
		visibleClass = '',
		exitClass = '',
		threshold = 0,
		rootMargin = '-5%',
		once = false,
		onExit,
		onEnter
	} = params;

	let enter = visibleClass.split(/\s+/).filter(Boolean);
	let exit = exitClass.split(/\s+/).filter(Boolean);
	let observer: IntersectionObserver;

	function createObserver() {
		observer?.disconnect();

		observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) {
						if (enter.length) node.classList.add(...enter);
						if (exit.length) node.classList.remove(...exit);
						onEnter?.(node);
						if (once) observer.unobserve(node);
					} else {
						if (!once) {
							if (enter.length) node.classList.remove(...enter);
							if (exit.length) node.classList.add(...exit);
							onExit?.(node);
						}
					}
				});
			},
			{ threshold, rootMargin }
		);

		observer.observe(node);
	}

	createObserver();

	return {
		update(newParams: AnimateOnScrollParams) {
			({ visibleClass = '', exitClass = '', threshold = 0, rootMargin = '-5%', once = false, onExit, onEnter } = newParams);
			enter = visibleClass.split(/\s+/).filter(Boolean);
			exit = exitClass.split(/\s+/).filter(Boolean);
			createObserver();
		},
		destroy() {
			observer.disconnect();
		}
	};
}
