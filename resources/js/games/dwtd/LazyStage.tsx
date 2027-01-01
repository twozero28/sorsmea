import { Component, lazy, Suspense, type ComponentProps } from 'react';

const Stage = lazy(() => import('./Stage'));

// 3D 코드와 모델 중 무엇이 누락돼도 대사와 저장은 계속 동작한다.
export default class LazyStage extends Component<ComponentProps<typeof Stage>> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (this.state.failed) return <p role="status">{this.props.message}</p>;
        return (
            <Suspense fallback={null}>
                <Stage {...this.props} />
            </Suspense>
        );
    }
}
